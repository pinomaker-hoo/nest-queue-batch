/**
 * Configuration options for the QueueBatch decorator
 */
export interface QueueBatchOptions {
  /**
   * Unique identifier for the lock.
   * Methods with the same key share the same lock.
   * @default ClassName_MethodName
   */
  key?: string;

  /**
   * Lock timeout in milliseconds.
   * The lock is automatically released after this duration to prevent deadlocks.
   * @default 60000 (1 minute)
   */
  timeout?: number;

  /**
   * Determines behavior when a task is already running.
   * - true: Queue the call and wait for the current execution to complete before running.
   * - false: Skip the call if another execution is in progress.
   * @default false
   */
  waitForCompletion?: boolean;
}
