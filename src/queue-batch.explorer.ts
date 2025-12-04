import {
  Injectable,
  Logger,
  OnModuleInit,
} from '@nestjs/common';
import { DiscoveryService, MetadataScanner, Reflector } from '@nestjs/core';
import { QUEUE_BATCH_METADATA } from './queue-batch.constants';
import { QueueBatchOptions } from './queue-batch.interface';
import { QueueBatchService } from './queue-batch.service';

/**
 * Explorer service that discovers and wraps methods decorated with @QueueBatch.
 *
 * This service runs on module initialization and scans all providers for methods
 * that have the QueueBatch decorator. It then wraps these methods to add
 * lock acquisition and release logic.
 */
@Injectable()
export class QueueBatchExplorer implements OnModuleInit {
  private readonly logger = new Logger(QueueBatchExplorer.name);

  constructor(
    private readonly discoveryService: DiscoveryService,
    private readonly metadataScanner: MetadataScanner,
    private readonly reflector: Reflector,
    private readonly queueBatchService: QueueBatchService,
  ) {}

  /**
   * Called when the module is initialized.
   * Triggers the discovery and wrapping of decorated methods.
   */
  onModuleInit() {
    this.explore();
  }

  /**
   * Discovers all providers and scans their methods for QueueBatch decorator.
   */
  private explore() {
    const providers = this.discoveryService.getProviders();

    providers
      .filter((wrapper) => wrapper.isDependencyTreeStatic() && wrapper.instance)
      .forEach((wrapper) => {
        const { instance } = wrapper;
        const prototype = Object.getPrototypeOf(instance);

        this.metadataScanner.getAllMethodNames(prototype).forEach((methodName) => {
          this.wrapMethod(instance, methodName);
        });
      });
  }

  /**
   * Wraps a method with lock acquisition and release logic if it has QueueBatch metadata.
   *
   * @param instance - The service instance containing the method
   * @param methodName - The name of the method to potentially wrap
   */
  private wrapMethod(instance: any, methodName: string) {
    const methodRef = instance[methodName];
    if (!methodRef) return;

    // Check if method has QueueBatch decorator
    const metadata: QueueBatchOptions | undefined = this.reflector.get(
      QUEUE_BATCH_METADATA,
      methodRef,
    );

    if (!metadata) return;

    // Extract options with defaults
    const className = instance.constructor.name;
    const key = metadata.key ?? `${className}_${methodName}`;
    const timeout = metadata.timeout ?? 60000;
    const waitForCompletion = metadata.waitForCompletion ?? false;

    this.logger.log(`Wrapping method: ${className}.${methodName} with key: ${key}`);

    // Store references for use in wrapped function
    const originalMethod = methodRef.bind(instance);
    const queueBatchService = this.queueBatchService;
    const logger = this.logger;

    // Replace original method with wrapped version
    instance[methodName] = async function (...args: any[]) {
      let acquired = false;

      try {
        // Attempt to acquire lock based on configuration
        if (waitForCompletion) {
          acquired = await queueBatchService.waitAndAcquire(key, timeout);
        } else {
          acquired = queueBatchService.tryAcquire(key, timeout);
        }

        // Skip execution if lock not acquired (skip mode)
        if (!acquired) {
          logger.debug(`Skipping ${className}.${methodName}: already running`);
          return;
        }

        // Execute original method
        logger.debug(`Executing ${className}.${methodName}`);
        return await originalMethod(...args);
      } finally {
        // Release lock if it was acquired
        if (acquired) {
          queueBatchService.release(key);
          logger.debug(`Released lock for ${className}.${methodName}`);
        }
      }
    };
  }
}
