import type { UserEntity } from '../../database/entities/user.entity';
import type { AuthJwtPayload } from '../../security/jwt/jwt.types';

export {};

declare global {
  namespace Express {
    interface Request {
      correlationId?: string;
      clientIp?: string;
      auth?: AuthJwtPayload;
      user?: UserEntity;
      auditMeta?: Record<string, unknown>;
    }
  }
}
