import { Test, TestingModule } from '@nestjs/testing';
import { QueueBatchModule } from '../src/queue-batch.module';
import { QueueBatchService } from '../src/queue-batch.service';

describe('QueueBatchModule', () => {
  let module: TestingModule;
  let service: QueueBatchService;

  beforeEach(async () => {
    module = await Test.createTestingModule({
      imports: [QueueBatchModule],
    }).compile();

    service = module.get<QueueBatchService>(QueueBatchService);
  });

  afterEach(async () => {
    await module.close();
  });

  it('should be defined', () => {
    expect(module).toBeDefined();
  });

  it('should provide QueueBatchService', () => {
    expect(service).toBeDefined();
    expect(service).toBeInstanceOf(QueueBatchService);
  });

  it('should export QueueBatchService globally', async () => {
    const testModule = await Test.createTestingModule({
      imports: [QueueBatchModule],
    }).compile();

    const exportedService = testModule.get<QueueBatchService>(QueueBatchService);
    expect(exportedService).toBeDefined();

    await testModule.close();
  });
});
