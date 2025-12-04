import { Injectable } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { QueueBatchModule } from '../src/queue-batch.module';
import { QueueBatch } from '../src/queue-batch.decorator';
import { QueueBatchService } from '../src/queue-batch.service';

@Injectable()
class TestTaskService {
  executionCount = 0;
  executionOrder: number[] = [];
  private counter = 0;

  @QueueBatch()
  async taskWithDefaultOptions(): Promise<void> {
    this.executionCount++;
    const order = ++this.counter;
    this.executionOrder.push(order);
    await new Promise((resolve) => setTimeout(resolve, 100));
  }

  @QueueBatch({ key: 'custom-task' })
  async taskWithCustomKey(): Promise<void> {
    this.executionCount++;
    await new Promise((resolve) => setTimeout(resolve, 100));
  }

  @QueueBatch({ timeout: 50 })
  async taskWithShortTimeout(): Promise<void> {
    this.executionCount++;
    await new Promise((resolve) => setTimeout(resolve, 200));
  }

  @QueueBatch({ waitForCompletion: true })
  async taskWithWait(): Promise<void> {
    this.executionCount++;
    const order = ++this.counter;
    this.executionOrder.push(order);
    await new Promise((resolve) => setTimeout(resolve, 50));
  }

  reset() {
    this.executionCount = 0;
    this.executionOrder = [];
    this.counter = 0;
  }
}

describe('QueueBatch Integration', () => {
  let module: TestingModule;
  let taskService: TestTaskService;
  let queueBatchService: QueueBatchService;

  beforeEach(async () => {
    module = await Test.createTestingModule({
      imports: [QueueBatchModule],
      providers: [TestTaskService],
    }).compile();

    await module.init();

    taskService = module.get<TestTaskService>(TestTaskService);
    queueBatchService = module.get<QueueBatchService>(QueueBatchService);
  });

  afterEach(async () => {
    taskService.reset();
    await module.close();
  });

  describe('skip mode (default)', () => {
    it('should skip concurrent executions', async () => {
      const promises = [
        taskService.taskWithDefaultOptions(),
        taskService.taskWithDefaultOptions(),
        taskService.taskWithDefaultOptions(),
      ];

      await Promise.all(promises);

      expect(taskService.executionCount).toBe(1);
    });

    it('should allow sequential executions after completion', async () => {
      await taskService.taskWithDefaultOptions();
      await taskService.taskWithDefaultOptions();

      expect(taskService.executionCount).toBe(2);
    });
  });

  describe('custom key', () => {
    it('should use custom key for locking', async () => {
      const promises = [
        taskService.taskWithCustomKey(),
        taskService.taskWithCustomKey(),
      ];

      await Promise.all(promises);

      expect(taskService.executionCount).toBe(1);
      expect(queueBatchService.isLocked('custom-task')).toBe(false);
    });
  });

  describe('timeout', () => {
    it('should auto-release lock after timeout', async () => {
      const task1 = taskService.taskWithShortTimeout();

      await new Promise((resolve) => setTimeout(resolve, 100));

      const task2 = taskService.taskWithShortTimeout();

      await Promise.all([task1, task2]);

      expect(taskService.executionCount).toBe(2);
    });
  });

  describe('waitForCompletion mode', () => {
    it('should wait and execute all tasks sequentially', async () => {
      const promises = [
        taskService.taskWithWait(),
        taskService.taskWithWait(),
        taskService.taskWithWait(),
      ];

      await Promise.all(promises);

      expect(taskService.executionCount).toBe(3);
      expect(taskService.executionOrder).toEqual([1, 2, 3]);
    });
  });

  describe('different methods', () => {
    it('should lock different methods independently', async () => {
      const promises = [
        taskService.taskWithDefaultOptions(),
        taskService.taskWithCustomKey(),
      ];

      await Promise.all(promises);

      expect(taskService.executionCount).toBe(2);
    });
  });
});
