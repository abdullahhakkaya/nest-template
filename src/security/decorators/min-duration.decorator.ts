import { SetMetadata } from '@nestjs/common';

export const MIN_DURATION_KEY = 'minDurationEnabled';
export const EnforceMinDuration = (): MethodDecorator & ClassDecorator =>
  SetMetadata(MIN_DURATION_KEY, true);
