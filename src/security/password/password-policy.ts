import {
  registerDecorator,
  ValidationArguments,
  ValidationOptions,
} from 'class-validator';

export const PASSWORD_POLICY_REGEX =
  /^(?=.{8,72}$)(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9])[^ \t\r\n]+$/;

export function isValidPasswordPolicy(password: string): boolean {
  return PASSWORD_POLICY_REGEX.test(password);
}

export function IsStrongPasswordPolicy(
  validationOptions?: ValidationOptions,
): PropertyDecorator {
  return (target: object, propertyName: string | symbol) => {
    registerDecorator({
      name: 'IsStrongPasswordPolicy',
      target: target.constructor,
      propertyName: String(propertyName),
      options: validationOptions,
      validator: {
        validate(value: unknown): boolean {
          return typeof value === 'string' && isValidPasswordPolicy(value);
        },
        defaultMessage(args?: ValidationArguments): string {
          return `${args?.property ?? 'password'} does not meet password policy requirements`;
        },
      },
    });
  };
}
