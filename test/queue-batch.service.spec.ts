import { QueueBatchService } from '../src/queue-batch.service';

describe('QueueBatchService', () => {
  let service: QueueBatchService;

  beforeEach(() => {
    service = new QueueBatchService();
  });

  afterEach(() => {
    service.onModuleDestroy();
  });

  describe('tryAcquire', () => {
    it('should acquire lock when not locked', () => {
      const result = service.tryAcquire('test-key', 60000);
      expect(result).toBe(true);
    });

    it('should fail to acquire lock when already locked', () => {
      service.tryAcquire('test-key', 60000);
      const result = service.tryAcquire('test-key', 60000);
      expect(result).toBe(false);
    });

    it('should allow different keys to acquire locks independently', () => {
      const result1 = service.tryAcquire('key-1', 60000);
      const result2 = service.tryAcquire('key-2', 60000);
      expect(result1).toBe(true);
      expect(result2).toBe(true);
    });

    it('should acquire lock after timeout expires', async () => {
      service.tryAcquire('test-key', 50);

      await new Promise((resolve) => setTimeout(resolve, 100));

      const result = service.tryAcquire('test-key', 60000);
      expect(result).toBe(true);
    });
  });

  describe('release', () => {
    it('should release lock successfully', () => {
      service.tryAcquire('test-key', 60000);
      expect(service.isLocked('test-key')).toBe(true);

      service.release('test-key');
      expect(service.isLocked('test-key')).toBe(false);
    });

    it('should allow reacquiring lock after release', () => {
      service.tryAcquire('test-key', 60000);
      service.release('test-key');

      const result = service.tryAcquire('test-key', 60000);
      expect(result).toBe(true);
    });

    it('should not throw when releasing non-existent lock', () => {
      expect(() => service.release('non-existent')).not.toThrow();
    });
  });

  describe('isLocked', () => {
    it('should return false for non-existent key', () => {
      expect(service.isLocked('non-existent')).toBe(false);
    });

    it('should return true for locked key', () => {
      service.tryAcquire('test-key', 60000);
      expect(service.isLocked('test-key')).toBe(true);
    });

    it('should return false after lock is released', () => {
      service.tryAcquire('test-key', 60000);
      service.release('test-key');
      expect(service.isLocked('test-key')).toBe(false);
    });

    it('should return false after timeout expires', async () => {
      service.tryAcquire('test-key', 50);

      await new Promise((resolve) => setTimeout(resolve, 100));

      expect(service.isLocked('test-key')).toBe(false);
    });
  });

  describe('waitAndAcquire', () => {
    it('should acquire immediately when not locked', async () => {
      const result = await service.waitAndAcquire('test-key', 60000);
      expect(result).toBe(true);
    });

    it('should wait and acquire after release', async () => {
      service.tryAcquire('test-key', 60000);

      const waitPromise = service.waitAndAcquire('test-key', 60000);

      setTimeout(() => {
        service.release('test-key');
      }, 50);

      const result = await waitPromise;
      expect(result).toBe(true);
    });

    it('should handle multiple waiters in queue', async () => {
      service.tryAcquire('test-key', 60000);

      const results: number[] = [];

      const wait1 = service.waitAndAcquire('test-key', 60000).then(() => {
        results.push(1);
        service.release('test-key');
      });

      const wait2 = service.waitAndAcquire('test-key', 60000).then(() => {
        results.push(2);
        service.release('test-key');
      });

      setTimeout(() => {
        service.release('test-key');
      }, 50);

      await Promise.all([wait1, wait2]);

      expect(results).toHaveLength(2);
      expect(results).toContain(1);
      expect(results).toContain(2);
    });
  });

  describe('auto-release on timeout', () => {
    it('should auto-release lock after timeout', async () => {
      service.tryAcquire('test-key', 50);

      expect(service.isLocked('test-key')).toBe(true);

      await new Promise((resolve) => setTimeout(resolve, 100));

      expect(service.isLocked('test-key')).toBe(false);
    });
  });

  describe('onModuleDestroy', () => {
    it('should clear all locks and timeouts', () => {
      service.tryAcquire('key-1', 60000);
      service.tryAcquire('key-2', 60000);

      service.onModuleDestroy();

      expect(service.isLocked('key-1')).toBe(false);
      expect(service.isLocked('key-2')).toBe(false);
    });
  });
});
