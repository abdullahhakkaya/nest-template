export const MAIL_QUEUE_NAME = 'mail';

export enum MailJobName {
  MAIL_SEND_EMAIL_VERIFY = 'MAIL_SEND_EMAIL_VERIFY',
  MAIL_SEND_PASSWORD_RESET = 'MAIL_SEND_PASSWORD_RESET',
  MAIL_SEND_NEW_EMAIL_VERIFY = 'MAIL_SEND_NEW_EMAIL_VERIFY',
  MAIL_NOTIFY_OLD_EMAIL_CHANGE = 'MAIL_NOTIFY_OLD_EMAIL_CHANGE',
}

export interface BaseMailJobData {
  to: string;
  correlationId?: string;
}

export interface MailVerifyJobData extends BaseMailJobData {
  token: string;
}

export interface MailPasswordResetJobData extends BaseMailJobData {
  token: string;
}

export interface MailNewEmailVerifyJobData extends BaseMailJobData {
  token: string;
}

export interface MailNotifyOldEmailChangeData extends BaseMailJobData {
  newEmail: string;
}
