import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  OneToOne,
  PrimaryColumn,
} from 'typeorm';
import { UserEntity } from './user.entity';

export enum UserMfaTotpStatus {
  PENDING = 'PENDING',
  ACTIVE = 'ACTIVE',
}

@Entity({ name: 'user_mfa_totp' })
export class UserMfaTotpEntity {
  @PrimaryColumn({ name: 'user_id', type: 'uuid' })
  userId!: string;

  @Column({
    type: 'enum',
    enum: UserMfaTotpStatus,
    enumName: 'mfa_totp_status_enum',
    default: UserMfaTotpStatus.PENDING,
  })
  status!: UserMfaTotpStatus;

  @Column({ name: 'secret_ciphertext', type: 'bytea' })
  secretCiphertext!: Buffer;

  @Column({ name: 'secret_iv', type: 'bytea' })
  secretIv!: Buffer;

  @Column({ name: 'secret_tag', type: 'bytea' })
  secretTag!: Buffer;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;

  @Column({ name: 'activated_at', type: 'timestamptz', nullable: true })
  activatedAt!: Date | null;

  @OneToOne(() => UserEntity, (user) => user.mfaTotp, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'user_id' })
  user!: UserEntity;
}
