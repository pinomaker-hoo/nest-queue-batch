import { SetMetadata } from '@nestjs/common';
import { QUEUE_BATCH_METADATA } from './queue-batch.constants';
import { QueueBatchOptions } from './queue-batch.interface';

/**
 * Decorator to prevent duplicate execution of scheduled tasks.
 *
 * When applied to a method, it ensures that only one instance of the method
 * runs at a time. If the method is called while a previous execution is still
 * running, the behavior depends on the `waitForCompletion` option.
 *
 * @param options - Configuration options for the decorator
 * @returns MethodDecorator
 *
 * @example
 * ```typescript
 * // Basic usage - skip if already running
 * @Cron('0 * * * * *')
 * @QueueBatch()
 * async handleCron() {
 *   // This method will not run concurrently
 * }
 *
 * // With custom options
 * @Cron('0 * * * * *')
 * @QueueBatch({ key: 'my-job', timeout: 30000 })
 * async handleCronWithOptions() {
 *   // Custom key and 30 second timeout
 * }
 *
 * // Wait mode - queue and execute after previous completes
 * @Cron('0 * * * * *')
 * @QueueBatch({ waitForCompletion: true })
 * async handleCronWithWait() {
 *   // Will wait for previous execution to complete
 * }
 * ```
 */
export function QueueBatch(options?: QueueBatchOptions): MethodDecorator {
  return (
    target: object,
    propertyKey: string | symbol,
    descriptor: PropertyDescriptor,
  ) => {
    SetMetadata(QUEUE_BATCH_METADATA, {
      key: options?.key,
      timeout: options?.timeout ?? 60000,
      waitForCompletion: options?.waitForCompletion ?? false,
    })(target, propertyKey, descriptor);

    return descriptor;
  };
}
