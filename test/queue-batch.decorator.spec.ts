import 'reflect-metadata';
import { QueueBatch } from '../src/queue-batch.decorator';
import { QUEUE_BATCH_METADATA } from '../src/queue-batch.constants';

describe('QueueBatch Decorator', () => {
  it('should set default metadata', () => {
    class TestClass {
      @QueueBatch()
      testMethod() {}
    }

    const instance = new TestClass();
    const metadata = Reflect.getMetadata(
      QUEUE_BATCH_METADATA,
      instance.testMethod,
    );

    expect(metadata).toBeDefined();
    expect(metadata.timeout).toBe(60000);
    expect(metadata.waitForCompletion).toBe(false);
    expect(metadata.key).toBeUndefined();
  });

  it('should set custom key', () => {
    class TestClass {
      @QueueBatch({ key: 'custom-key' })
      testMethod() {}
    }

    const instance = new TestClass();
    const metadata = Reflect.getMetadata(
      QUEUE_BATCH_METADATA,
      instance.testMethod,
    );

    expect(metadata.key).toBe('custom-key');
  });

  it('should set custom timeout', () => {
    class TestClass {
      @QueueBatch({ timeout: 30000 })
      testMethod() {}
    }

    const instance = new TestClass();
    const metadata = Reflect.getMetadata(
      QUEUE_BATCH_METADATA,
      instance.testMethod,
    );

    expect(metadata.timeout).toBe(30000);
  });

  it('should set waitForCompletion option', () => {
    class TestClass {
      @QueueBatch({ waitForCompletion: true })
      testMethod() {}
    }

    const instance = new TestClass();
    const metadata = Reflect.getMetadata(
      QUEUE_BATCH_METADATA,
      instance.testMethod,
    );

    expect(metadata.waitForCompletion).toBe(true);
  });

  it('should set all options together', () => {
    class TestClass {
      @QueueBatch({
        key: 'my-job',
        timeout: 5000,
        waitForCompletion: true,
      })
      testMethod() {}
    }

    const instance = new TestClass();
    const metadata = Reflect.getMetadata(
      QUEUE_BATCH_METADATA,
      instance.testMethod,
    );

    expect(metadata.key).toBe('my-job');
    expect(metadata.timeout).toBe(5000);
    expect(metadata.waitForCompletion).toBe(true);
  });

  it('should preserve method functionality', () => {
    class TestClass {
      @QueueBatch()
      testMethod(a: number, b: number): number {
        return a + b;
      }
    }

    const instance = new TestClass();
    const result = instance.testMethod(2, 3);

    expect(result).toBe(5);
  });
});
