import { Test, TestingModule } from '@nestjs/testing';
import { FramesService } from './frames.service';
import { PrismaService } from '../prisma.service';

describe('FramesService', () => {
  let service: FramesService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        FramesService,
        {
          provide: PrismaService,
          useValue: {
            frame: {
              create: jest.fn(),
              findMany: jest.fn(),
              findUnique: jest.fn(),
              delete: jest.fn(),
            },
          },
        },
      ],
    }).compile();

    service = module.get<FramesService>(FramesService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });
});

