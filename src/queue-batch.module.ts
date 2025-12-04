import { Module, Global } from '@nestjs/common';
import { DiscoveryModule } from '@nestjs/core';
import { QueueBatchService } from './queue-batch.service';
import { QueueBatchExplorer } from './queue-batch.explorer';

/**
 * Global module that provides queue batch functionality.
 *
 * Import this module in your root AppModule to enable the @QueueBatch decorator
 * throughout your application.
 *
 * @example
 * ```typescript
 * import { Module } from '@nestjs/common';
 * import { ScheduleModule } from '@nestjs/schedule';
 * import { QueueBatchModule } from 'nest-queue-batch';
 *
 * @Module({
 *   imports: [
 *     ScheduleModule.forRoot(),
 *     QueueBatchModule,
 *   ],
 * })
 * export class AppModule {}
 * ```
 */
@Global()
@Module({
  imports: [DiscoveryModule],
  providers: [QueueBatchService, QueueBatchExplorer],
  exports: [QueueBatchService],
})
export class QueueBatchModule {}
