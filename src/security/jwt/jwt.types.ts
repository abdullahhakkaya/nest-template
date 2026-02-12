import { UserRole } from '../../database/entities/user.entity';

export interface AuthJwtPayload {
  sub: string;
  tv: number;
  role?: UserRole;
  iat?: number;
  exp?: number;
}
