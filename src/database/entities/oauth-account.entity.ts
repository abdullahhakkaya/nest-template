import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  Unique,
} from 'typeorm';
import { UserEntity } from './user.entity';

export enum OauthProvider {
  GOOGLE = 'GOOGLE',
}

@Entity({ name: 'oauth_accounts' })
@Unique('uq_oauth_accounts_provider_subject', ['provider', 'providerSubject'])
@Unique('uq_oauth_accounts_user_provider', ['userId', 'provider'])
export class OauthAccountEntity {
  @PrimaryGeneratedColumn('uuid', { name: 'id' })
  id!: string;

  @Column({ name: 'user_id', type: 'uuid' })
  userId!: string;

  @Column({
    type: 'enum',
    enum: OauthProvider,
    enumName: 'oauth_provider_enum',
  })
  provider!: OauthProvider;

  @Column({ name: 'provider_subject', type: 'text' })
  providerSubject!: string;

  @Column({ name: 'email_at_provider', type: 'citext', nullable: true })
  emailAtProvider!: string | null;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;

  @ManyToOne(() => UserEntity, (user) => user.oauthAccounts, {
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'user_id' })
  user!: UserEntity;
}
