import { Injectable, Logger, OnModuleDestroy } from '@nestjs/common';

/**
 * Internal interface representing lock state information
 */
interface LockInfo {
  /** Whether the lock is currently held */
  isLocked: boolean;
  /** Timestamp when the lock was acquired */
  lockedAt: number;
  /** Lock timeout duration in milliseconds */
  timeout: number;
  /** Queue of callbacks waiting for the lock */
  waitQueue: Array<() => void>;
}

/**
 * Service responsible for managing locks to prevent duplicate task execution.
 *
 * This service provides mutex-like functionality with automatic timeout-based
 * lock release to prevent deadlocks. It supports both immediate acquisition
 * (try-acquire) and waiting acquisition patterns.
 *
 * @example
 * ```typescript
 * // Manual lock management
 * if (this.queueBatchService.tryAcquire('my-key', 60000)) {
 *   try {
 *     await this.doWork();
 *   } finally {
 *     this.queueBatchService.release('my-key');
 *   }
 * }
 * ```
 */
@Injectable()
export class QueueBatchService implements OnModuleDestroy {
  private readonly logger = new Logger(QueueBatchService.name);
  /** Map storing lock information keyed by lock identifier */
  private readonly locks = new Map<string, LockInfo>();
  /** Map storing timeout handles for auto-release functionality */
  private readonly timeoutHandles = new Map<string, NodeJS.Timeout>();

  /**
   * Cleanup method called when the module is destroyed.
   * Clears all timeouts and releases all locks.
   */
  onModuleDestroy() {
    this.timeoutHandles.forEach((handle) => clearTimeout(handle));
    this.timeoutHandles.clear();
    this.locks.clear();
  }

  /**
   * Attempts to acquire a lock for the given key.
   *
   * @param key - Unique identifier for the lock
   * @param timeout - Lock timeout in milliseconds. Lock auto-releases after this duration.
   * @returns true if lock was acquired, false if lock is already held
   */
  tryAcquire(key: string, timeout: number): boolean {
    const now = Date.now();
    const lockInfo = this.locks.get(key);

    // Acquire if no lock exists or if existing lock has timed out
    if (!lockInfo || !lockInfo.isLocked || now - lockInfo.lockedAt > lockInfo.timeout) {
      if (lockInfo?.isLocked) {
        this.logger.warn(`Lock timeout for key: ${key}, forcing release`);
      }

      this.locks.set(key, {
        isLocked: true,
        lockedAt: now,
        timeout,
        waitQueue: lockInfo?.waitQueue ?? [],
      });

      this.setTimeoutForLock(key, timeout);
      return true;
    }

    return false;
  }

  /**
   * Waits for the lock to become available and then acquires it.
   * Used when waitForCompletion option is enabled.
   *
   * @param key - Unique identifier for the lock
   * @param timeout - Lock timeout in milliseconds
   * @returns Promise that resolves to true when lock is acquired
   */
  async waitAndAcquire(key: string, timeout: number): Promise<boolean> {
    if (this.tryAcquire(key, timeout)) {
      return true;
    }

    return new Promise<boolean>((resolve) => {
      const lockInfo = this.locks.get(key);
      if (!lockInfo) {
        resolve(this.tryAcquire(key, timeout));
        return;
      }

      // Add callback to wait queue - will be called when lock is released
      lockInfo.waitQueue.push(() => {
        resolve(this.tryAcquire(key, timeout));
      });
    });
  }

  /**
   * Releases a lock for the given key.
   * If there are waiting tasks in the queue, the next one is notified.
   *
   * @param key - Unique identifier for the lock to release
   */
  release(key: string): void {
    const lockInfo = this.locks.get(key);
    if (!lockInfo) return;

    // Clear the timeout handle
    const timeoutHandle = this.timeoutHandles.get(key);
    if (timeoutHandle) {
      clearTimeout(timeoutHandle);
      this.timeoutHandles.delete(key);
    }

    lockInfo.isLocked = false;

    // Notify next waiting task if any
    const nextTask = lockInfo.waitQueue.shift();
    if (nextTask) {
      nextTask();
    }
  }

  /**
   * Checks if a lock is currently held for the given key.
   *
   * @param key - Unique identifier for the lock
   * @returns true if lock is held and not timed out, false otherwise
   */
  isLocked(key: string): boolean {
    const lockInfo = this.locks.get(key);
    if (!lockInfo) return false;

    const now = Date.now();
    // Check if lock has timed out
    if (lockInfo.isLocked && now - lockInfo.lockedAt > lockInfo.timeout) {
      return false;
    }

    return lockInfo.isLocked;
  }

  /**
   * Sets up automatic lock release after timeout.
   *
   * @param key - Unique identifier for the lock
   * @param timeout - Timeout duration in milliseconds
   */
  private setTimeoutForLock(key: string, timeout: number): void {
    // Clear existing timeout if any
    const existingHandle = this.timeoutHandles.get(key);
    if (existingHandle) {
      clearTimeout(existingHandle);
    }

    // Set new timeout for auto-release
    const handle = setTimeout(() => {
      this.logger.warn(`Auto-releasing lock due to timeout for key: ${key}`);
      this.release(key);
    }, timeout);

    this.timeoutHandles.set(key, handle);
  }
}
