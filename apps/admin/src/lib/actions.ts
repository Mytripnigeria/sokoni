import { useCallback } from 'react';

import { useToast } from '../components/toast';
import { messageOf } from './api';

/**
 * Runs one change against the API. Shows `success` on success, or the API's message on failure. Returns whether it
 * worked, and calls `onDone` (usually a reload) after success.
 */
export function useAction(onDone?: () => void) {
  const { notify } = useToast();
  return useCallback(
    async (task: () => Promise<unknown>, success?: string): Promise<boolean> => {
      try {
        await task();
        if (success) notify(success, 'success');
        onDone?.();
        return true;
      } catch (error) {
        notify(messageOf(error), 'danger');
        return false;
      }
    },
    [notify, onDone],
  );
}

/** Like useAction, but hands back what the API returned. Undefined when the call failed. */
export function useCall(onDone?: () => void) {
  const { notify } = useToast();
  return useCallback(
    async <T,>(task: () => Promise<T>, success?: string): Promise<T | undefined> => {
      try {
        const result = await task();
        if (success) notify(success, 'success');
        onDone?.();
        return result;
      } catch (error) {
        notify(messageOf(error), 'danger');
        return undefined;
      }
    },
    [notify, onDone],
  );
}
