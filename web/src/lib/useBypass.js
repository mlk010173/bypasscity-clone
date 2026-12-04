import { useCallback, useRef, useState } from 'react';
import { api, bypassStream } from './api.js';
import { pushHistory } from './history.js';

const emptyState = { status: 'idle', steps: [], result: null, error: null, input: '' };

export function useBypass() {
  const [state, setState] = useState(emptyState);
  const [history, setHistory] = useState([]);
  const abortRef = useRef(null);

  const run = useCallback(async (rawInput, { nocache = false } = {}) => {
    const input = String(rawInput || '').trim();
    if (!input) return null;
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    setState({ status: 'running', steps: [], result: null, error: null, input });
    const steps = [];
    try {
      const result = await bypassStream(input, {
        nocache,
        signal: controller.signal,
        onStep: (step) => { steps.push(step); setState((prev) => ({ ...prev, steps: [...steps] })); }
      });
      setState({ status: 'done', steps, result, error: null, input });
      setHistory(pushHistory({
        input: result.input || input,
        provider: result.provider?.name || null,
        type: result.result?.type,
        target: result.result?.type === 'link' ? result.result.url : result.result?.source,
        preview: result.result?.type === 'paste' ? (result.result.content || '').slice(0, 120) : null
      }));
      return result;
    } catch (error) {
      if (error.name === 'AbortError') return null;
      // streaming can be blocked by proxies: fall back to the plain endpoint
      try {
        const result = await api.bypass(input, { nocache });
        setState({ status: 'done', steps, result, error: null, input });
        setHistory(pushHistory({
          input: result.input || input,
          provider: result.provider?.name || null,
          type: result.result?.type,
          target: result.result?.type === 'link' ? result.result.url : result.result?.source
        }));
        return result;
      } catch (fallbackError) {
        setState({ status: 'error', steps, result: null, error: fallbackError, input });
        return null;
      }
    }
  }, []);

  const reset = useCallback(() => setState(emptyState), []);
  const cancel = useCallback(() => abortRef.current?.abort(), []);

  return { ...state, run, reset, cancel, history, setHistory };
}
